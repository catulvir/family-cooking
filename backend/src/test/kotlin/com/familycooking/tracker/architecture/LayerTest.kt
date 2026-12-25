package com.familycooking.tracker.architecture

import com.familycooking.tracker.photos.ObjectStorage
import com.tngtech.archunit.base.DescribedPredicate
import com.tngtech.archunit.core.domain.JavaClass
import com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage
import com.tngtech.archunit.core.importer.ImportOption
import com.tngtech.archunit.junit.AnalyzeClasses
import com.tngtech.archunit.junit.ArchTest
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses
import jakarta.servlet.Filter
import org.springframework.stereotype.Component
import org.springframework.stereotype.Repository
import org.springframework.stereotype.Service
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.bind.annotation.RestControllerAdvice

/** Controllers speak HTTP, services decide, repositories and Storage adapters persist. */
@AnalyzeClasses(packages = ["com.familycooking.tracker"], importOptions = [ImportOption.DoNotIncludeTests::class])
class LayerTest {
    private companion object {
        val web = layer("web classes") {
            it.isAnnotatedWith(RestController::class.java) || it.isAnnotatedWith(RestControllerAdvice::class.java) ||
                it.isAssignableTo(Filter::class.java)
        }
        val persistence = layer("repositories and storage adapters") {
            it.isAnnotatedWith(Repository::class.java) || it.simpleName.endsWith("Repository") || it.isAssignableTo(ObjectStorage::class.java)
        }
        val business = layer("services") {
            (it.isAnnotatedWith(Service::class.java) || it.isAnnotatedWith(Component::class.java)) && !web.test(it) && !persistence.test(it)
        }

        fun layer(name: String, matches: (JavaClass) -> Boolean) = object : DescribedPredicate<JavaClass>(name) {
            // Lambdas and other nested classes belong to the layer of the class that declares them.
            override fun test(type: JavaClass) =
                type.packageName.startsWith("com.familycooking.tracker") && matches(generateSequence(type) { it.enclosingClass.orElse(null) }.last())
        }
    }

    @ArchTest
    val `web classes reach data only through services` =
        noClasses().that(web).should().dependOnClassesThat(persistence)

    @ArchTest
    val `services do not know about HTTP` =
        noClasses().that(business).should().dependOnClassesThat(
            resideInAnyPackage("org.springframework.web..", "org.springframework.http..", "jakarta.servlet..", "java.net.http.."),
        )

    @ArchTest
    val `no SQL outside repositories` =
        noClasses().that(DescribedPredicate.not(persistence)).should().dependOnClassesThat(
            resideInAnyPackage("org.springframework.jdbc..", "org.springframework.data..", "java.sql.."),
        )

    @ArchTest
    val `repositories depend on neither services nor web classes` =
        noClasses().that(persistence).should().dependOnClassesThat(web.or(business))

    @ArchTest
    val `repositories do not handle API requests and responses` =
        noClasses().that(persistence).should().dependOnClassesThat(
            layer("request and response types") { it.simpleName.endsWith("Request") || it.simpleName.endsWith("Response") },
        )
}
